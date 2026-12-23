import { redirect } from "next/navigation";

// Provisional: el sitio público llega en el requerimiento 017.
export default function Home() {
  redirect("/estado");
}
