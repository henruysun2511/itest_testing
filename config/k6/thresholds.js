export const defaultThresholds = {
  http_req_failed: ['rate<0.01'],
  http_req_duration: ['p(95)<800'],
};

export const performanceTrendStats=['avg','min','med','max','p(90)','p(95)','p(99)'];
export function lookupThresholds(prefix, p95=1000) {
  return {
    [prefix+'_duration']:['p(95)<='+p95,'p(99)<=2000'],
    [prefix+'_5xx']:['rate<0.005'],
    [prefix+'_invalid']:['rate==0'],
    [prefix+'_auth_error']:['rate==0'],
    [prefix+'_unexpected_status']:['rate==0'],
    [prefix+'_requests']:['count>0'],
    [prefix+'_success']:['count>0']
  };
}
