import Link from "next/link";
import { FamilyTree } from "./tree";

export default function PeoplePage() {
  return (
    <main style={{ maxWidth: 720, margin: "2rem auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>Family Tree</h1>
        <Link href="/people/new">+ Add person</Link>
      </div>
      <FamilyTree />
    </main>
  );
}
