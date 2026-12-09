import { dbFaultEnabled, withDatabaseFault } from '@helpers/integration/fault.helper';
const flags=['ACC_DB_FAULT','SES_DB_FAULT'];
export const withDatabasePaused = <T>(run:()=>Promise<T>) => withDatabaseFault(run,flags);
export function dbFaultTest(name:string,run:()=>Promise<void>){
  (dbFaultEnabled(...flags)?it:it.skip)(name,run,90000);
}
