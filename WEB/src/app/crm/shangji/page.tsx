import { redirect } from "next/navigation";
import { SHANGJI_BASE_PATH } from "@/lib/shangji/auth-constants";

export default function ShangjiIndexPage() {
  redirect(`${SHANGJI_BASE_PATH}/opportunities`);
}
