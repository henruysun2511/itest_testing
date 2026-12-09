import { withDatabaseFault } from '@helpers/integration/fault.helper';
export const withDatabasePaused = <T>(run:()=>Promise<T>) => withDatabaseFault(run,['SES_DB_FAULT']);
