export type {
  NetworkAdapter,
  PingResult,
  WgStatus,
  PortProbeResult,
  IsolationTestResult,
  ControlTestResult,
  UploadTestResult,
  StabilityTestResult,
  RecoveryTestResult,
  ExclusiveTestResult,
} from './networkAdapter';

export {
  mockNetworkAdapter,
  realNetworkAdapter,
  getNetworkAdapter,
  setNetworkAdapter,
} from './mockNetworkAdapter';

export { default } from './mockNetworkAdapter';
