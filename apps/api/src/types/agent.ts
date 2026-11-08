import { IAgent } from '../models/Agent.js';
import { IEndpoint } from '../models/Endpoint.js';

declare global {
  namespace Express {
    interface Request {
      agent?: IAgent;
      endpoint?: IEndpoint;
    }
  }
}

