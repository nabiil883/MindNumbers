import Studio from "./Studio";
import { viewer } from "./viewer";
import { Welcome } from "../components/Welcome";
export const dynamic = "force-dynamic";
export default async function Home() {
  const user = await viewer();
  return user ? (
    <Studio key={user.scope} user={user} />
  ) : (
    <Welcome user={null} />
  );
}
