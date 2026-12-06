import { Nav } from "../../components/site/Nav";
import { Sandbox } from "../../components/sandbox/Sandbox";

export const metadata = { title: "Jaldi Aa sandbox" };

export default function Page() {
  return <><Nav /><main className="flex-1"><Sandbox /></main></>;
}
