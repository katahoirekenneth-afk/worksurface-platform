// Supplied SDD sample tasks; not operational data.
export const projects={
  "hotel": [
    {
      "id": "h1",
      "name": "Inspect rooms and list defects",
      "low": 6,
      "likely": 10,
      "high": 16,
      "people": 2,
      "after": [],
      "space": "studio"
    },
    {
      "id": "h2",
      "name": "Agree scope and budget",
      "low": 3,
      "likely": 4,
      "high": 8,
      "people": 1,
      "after": [
        "h1"
      ],
      "space": "theatre"
    },
    {
      "id": "h3",
      "name": "Order materials",
      "low": 4,
      "likely": 6,
      "high": 12,
      "people": 1,
      "after": [
        "h2"
      ],
      "space": "studio"
    },
    {
      "id": "h4",
      "name": "Repair plumbing and lights",
      "low": 20,
      "likely": 30,
      "high": 46,
      "people": 3,
      "after": [
        "h3"
      ],
      "space": "stage"
    },
    {
      "id": "h5",
      "name": "Paint walls",
      "low": 40,
      "likely": 50,
      "high": 72,
      "people": 4,
      "after": [
        "h4"
      ],
      "space": "stage"
    },
    {
      "id": "h6",
      "name": "Train housekeeping on the new standard",
      "low": 4,
      "likely": 6,
      "high": 8,
      "people": 1,
      "after": [
        "h2"
      ],
      "space": "studio"
    },
    {
      "id": "h7",
      "name": "Deep clean and dress rooms",
      "low": 15,
      "likely": 20,
      "high": 28,
      "people": 4,
      "after": [
        "h5",
        "h6"
      ],
      "space": "stage"
    },
    {
      "id": "h8",
      "name": "Release rooms for sale",
      "low": 1,
      "likely": 2,
      "high": 4,
      "people": 1,
      "after": [
        "h7"
      ],
      "space": "theatre"
    }
  ],
  "engineering": [
    {
      "id": "f1",
      "name": "Collect brief and architectural drawings",
      "low": 4,
      "likely": 8,
      "high": 14,
      "people": 1,
      "after": [],
      "space": "studio"
    },
    {
      "id": "f2",
      "name": "Survey site and power supply",
      "low": 6,
      "likely": 8,
      "high": 16,
      "people": 2,
      "after": [
        "f1"
      ],
      "space": "stage"
    },
    {
      "id": "f3",
      "name": "Calculate loads",
      "low": 8,
      "likely": 12,
      "high": 20,
      "people": 1,
      "after": [
        "f1",
        "f2"
      ],
      "space": "stage"
    },
    {
      "id": "f4",
      "name": "Lay out lighting and sockets",
      "low": 16,
      "likely": 24,
      "high": 38,
      "people": 2,
      "after": [
        "f1"
      ],
      "space": "stage"
    },
    {
      "id": "f5",
      "name": "Size cables and distribution boards",
      "low": 10,
      "likely": 16,
      "high": 28,
      "people": 1,
      "after": [
        "f3",
        "f4"
      ],
      "space": "stage"
    },
    {
      "id": "f6",
      "name": "Draw single-line diagram",
      "low": 6,
      "likely": 8,
      "high": 14,
      "people": 1,
      "after": [
        "f5"
      ],
      "space": "stage"
    },
    {
      "id": "f7",
      "name": "Prepare quantities and cost",
      "low": 6,
      "likely": 10,
      "high": 18,
      "people": 1,
      "after": [
        "f5"
      ],
      "space": "studio"
    },
    {
      "id": "f8",
      "name": "Senior engineer review and issue",
      "low": 4,
      "likely": 8,
      "high": 14,
      "people": 1,
      "after": [
        "f6",
        "f7"
      ],
      "space": "theatre"
    }
  ]
};
