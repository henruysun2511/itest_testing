import { withDatabaseFault } from '@helpers/integration/fault.helper';
export const withDatabasePaused = <T>(run:()=>Promise<T>, hooks?:{disconnect:()=>Promise<void>;reconnect:()=>Promise<void>}) => withDatabaseFault(run,['SES_DB_FAULT'],hooks);
