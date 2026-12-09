// All sizes are the workbook workloads, not reduced smoke values.
module.exports={
 'PT-PERF002-05':{groups:[1000],kind:'heartbeat',seconds:960},
 'PT-PERF002-06':{groups:[750],kind:'overload',seconds:660,join:true},
 'PT-PERF003-01':{groups:[500],kind:'draft',seconds:780,models:true},
 'PT-PERF003-02':{groups:[200],kind:'soak',seconds:1920,models:true},
 'PT-PERF003-03':{groups:[200],kind:'rapid',seconds:330,essay:true},
 'PT-PERF004-01':{groups:[200],kind:'submit',seconds:5},
 'PT-PERF004-02':{groups:[500],kind:'submit',seconds:60},
 'PT-PERF004-03':{groups:[200,500],kind:'close',seconds:600,repeat:3},
 'PT-PERF004-04':{groups:[200,500],kind:'mixed',seconds:720,models:true},
 'PT-PERF004-05':{groups:[50],kind:'sequential',seconds:600}
};
