import { PersonForm } from "../person-form";

export default function NewPersonPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-12 pt-6 sm:px-8 sm:pt-10">
      <h1 className="font-serif text-3xl font-medium leading-tight tracking-tight sm:text-4xl">Add person</h1>
      <div className="mt-6">
        <PersonForm mode="create" />
      </div>
    </main>
  );
}
