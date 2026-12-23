import { ERRORS, NOTICES } from "@/lib/messages";

/** Avisos que chegam pela URL depois de um redirecionamento. */
export function Notice({ query, className = "mb-6" }: { query: { [key: string]: string | string[] | undefined }; className?: string }) {
  const error = ERRORS[String(query.erro)];
  const notice = NOTICES[String(query.aviso)];
  if (!error && !notice) return null;
  return (
    <p role={error ? "alert" : "status"} className={`rounded-md px-4 py-3 text-sm ${error ? "bg-rose-deep" : "bg-blue-deep"} ${className}`}>
      {error ?? notice}
    </p>
  );
}
