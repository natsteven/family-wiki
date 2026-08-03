import { PersonForm } from "../person-form";

export default function NewPersonPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-8">
      <h1 className="text-2xl font-bold tracking-tight">Add person</h1>
      <div className="mt-6">
        <PersonForm mode="create" />
      </div>
    </main>
  );
}
