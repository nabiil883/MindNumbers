import Studio from "../Studio";
import { viewer } from "../viewer";
export const dynamic = "force-dynamic";
export default async function Guest() {
  const user = await viewer();
  return <Studio key={user?.scope ?? "guest"} user={user} />;
}
