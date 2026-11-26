
export const environment = {
  production: false,

  iamApiUrl: 'http://localhost:8080',

  spaceManagementApiUrl: '/api/v1',

  iotMonitoringApiUrl: 'http://localhost:8082/api/v1',

  paymentApiUrl: '/payment-api/v1',

  reportApiUrl: '/report-api/v1',

  implementerDemoAssignments: {} as Readonly<Record<string, readonly string[]>>
};
