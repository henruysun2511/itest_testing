import { SecurityEvidence } from "@helpers/security/evidence.helper";
export {
  useQstFixture as useSecurityQst,
  examApi,
} from "../../integration/qst/qst.helper";
export const evidence = (id: string) => new SecurityEvidence(id, "qst");
