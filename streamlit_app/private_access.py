"""Fail-closed Supabase private workspace. No service key; no business writes."""
from __future__ import annotations

import base64
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass


class AccessError(Exception):
    """Safe public error, never contains a token or provider response."""


@dataclass(frozen=True)
class PrivateConfig:
    url: str
    key: str

    def __post_init__(self):
        if not isinstance(self.url, str) or not re.fullmatch(r"https://[a-z0-9]+\.supabase\.co", self.url):
            raise AccessError("Set an official HTTPS Supabase project URL, without a trailing slash.")
        if not isinstance(self.key, str):
            raise AccessError("Set a Supabase publishable (or legacy anon) key.")
        if self.key.startswith("sb_publishable_") and len(self.key) >= 25:
            return
        try:
            part = self.key.split(".")[1]
            payload = json.loads(base64.urlsafe_b64decode(part + "=" * (-len(part) % 4)))
            if payload.get("role") == "anon" and len(self.key.split(".")) == 3:
                return
        except (ValueError, IndexError, TypeError, AttributeError):
            pass
        raise AccessError("Only a publishable or legacy anon key is permitted; never use a privileged key.")


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class PrivateAccess:
    def __init__(self, config: PrivateConfig):
        self.config = config
        self.opener = urllib.request.build_opener(_NoRedirect())

    def _request(self, path, *, token=None, body=None):
        headers = {"apikey": self.config.key, "Accept": "application/json"}
        if token:
            headers["Authorization"] = "Bearer " + token
        data = None
        if body is not None:
            headers["Content-Type"] = "application/json"
            data = json.dumps(body).encode()
        req = urllib.request.Request(self.config.url + path, data=data, headers=headers)
        try:
            with self.opener.open(req, timeout=8) as res:
                return json.loads(res.read(262145))
        except (OSError, ValueError):
            raise AccessError("Private access denied or unavailable. Check your access and try again.") from None

    def sign_in(self, email, password):
        if not email or not password:
            raise AccessError("Enter your invited account credentials.")
        response = self._request("/auth/v1/token?grant_type=password", body={"email": email, "password": password})
        if not isinstance(response, dict):
            raise AccessError("No valid private session returned.")
        token, expires = response.get("access_token"), response.get("expires_in")
        if not isinstance(token, str) or not token or not isinstance(expires, (int, float)) or expires <= 0:
            raise AccessError("No valid private session returned.")
        session = {"token": token, "expires": time.time() + min(expires, 3600)}
        self.memberships(session)  # no session if membership check fails
        return session

    def memberships(self, session):
        if not session or time.time() >= session.get("expires", 0):
            raise AccessError("Private session expired. Sign in again.")
        token = session["token"]
        user = self._request("/auth/v1/user", token=token)
        if not isinstance(user, dict) or not user.get("id"):
            raise AccessError("Private user identity could not be verified.")
        rows = self._request("/rest/v1/rpc/rei_studio_my_orgs", token=token, body={})
        if not isinstance(rows, list) or not rows or any(
            not isinstance(r, dict) or not isinstance(r.get("org_id"), str)
            or r.get("role") not in ("admin", "operator", "reviewer", "learner")
            or r.get("origin") not in ("OBSERVED", "SYNTHETIC") for r in rows
        ):
            raise AccessError("No authorized organization membership.")
        return rows

    def workspace(self, session, org):
        if org not in {r["org_id"] for r in self.memberships(session)}:
            raise AccessError("Organization access denied.")
        query = urllib.parse.urlencode({"select": "org_id,display_name,pilot_status", "org_id": "eq." + org})
        rows = self._request("/rest/v1/rei_studio_workspace?" + query, token=session["token"])
        if not isinstance(rows, list) or len(rows) != 1 or not isinstance(rows[0], dict) or rows[0].get("org_id") != org or rows[0].get("pilot_status") != "SYNTHETIC_ONLY":
            raise AccessError("Authorized workspace not provisioned or unavailable.")
        return rows[0]
