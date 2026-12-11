import { redirect } from "next/navigation";

export default function ObrasParalisadasRedirectPage() {
    redirect("/transparencia/obras?status=Paralisada");
}
