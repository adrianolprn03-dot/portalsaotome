import { redirect } from "next/navigation";

export default function FiscaisContratosRedirectPage() {
    redirect("/transparencia/contratos?tab=fiscais");
}
