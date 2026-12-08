// Wrapper HTTP client dùng chung cho kiểm thử API
import { environment } from '@config/environment';

export class ApiClient {
  constructor(public readonly baseUrl: string = environment.backendUrl) {}
}
