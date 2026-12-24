// Hotel sample board from the Guide v0.3 training package. Sample times in 1-hour blocks; not real hotel data.
const T=(id,title,priority,after,g,step=0,remaining=0)=>({id,title,priority,after,step,remaining,gates:g.map(([dept,blocks])=>({dept,blocks}))});
export const hotel=[
 T('t1','Fix water heater, floor 2',3,null,[['Front office',1],['Maintenance',3],['Maintenance',1],['Housekeeping',1]]),
 T('t2','Turn over floor 2 rooms',3,'t1',[['Housekeeping',1],['Housekeeping',4],['Housekeeping',1],['Front office',1]]),
 T('t3','Wedding menu costing',2,null,[['Kitchen',1],['Kitchen',2],['Finance',1],['Sales',1]]),
 T('t4','Wedding deposit invoice',3,'t3',[['Sales',1],['Finance',1],['Finance',1],['Front office',1]]),
 T('t5','Generator service',1,null,[['Maintenance',1],['Maintenance',4],['Maintenance',1],['Finance',1]]),
 T('t6','Linen stock count',1,null,[['Housekeeping',1],['Housekeeping',2],['Housekeeping',1],['Finance',1]]),
 T('t7','Conference room setup',2,null,[['Sales',1],['Housekeeping',2],['Maintenance',1],['Front office',1]]),
 T('t8','Breakfast stock order',2,null,[['Kitchen',1],['Kitchen',1],['Finance',1],['Front office',1]])];
