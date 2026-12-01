import { Welcome } from "../../components/Welcome";
import { viewer } from "../viewer";
export const dynamic = "force-dynamic";
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const to = (await searchParams).next === "arena" ? "/#arena" : "/";
  return <Welcome user={await viewer()} next={to} />;
}
