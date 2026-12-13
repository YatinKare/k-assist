import Landmark from "@lucide/svelte/icons/landmark";
import Smartphone from "@lucide/svelte/icons/smartphone";
import FileText from "@lucide/svelte/icons/file-text";
import House from "@lucide/svelte/icons/house";
import GraduationCap from "@lucide/svelte/icons/graduation-cap";
import Luggage from "@lucide/svelte/icons/luggage";

export const services = [
  { title: "Bank visits", detail: "A familiar face for the unfamiliar paperwork.", icon: Landmark, position: "0% 0%", alt: "A cream bank building floating among cobalt-blue clouds" },
  { title: "Phone setup", detail: "Get connected, with someone who knows the process.", icon: Smartphone, position: "100% 0%", alt: "An illustrated smartphone and SIM card floating in the clouds" },
  { title: "Government forms", detail: "Work through forms and appointments together.", icon: FileText, position: "0% 50%", alt: "An illustrated document and stamp among white clouds" },
  { title: "Housing appointments", detail: "Bring someone along to your next viewing.", icon: House, position: "100% 50%", alt: "A small illustrated apartment building with a golden key in the sky" },
  { title: "University admin", detail: "A helping hand with campus life and administration.", icon: GraduationCap, position: "0% 100%", alt: "An illustrated university, graduation cap and book on a cloud" },
  { title: "Shopping & reservations", detail: "Help with shopping, travel plans and reservations.", icon: Luggage, position: "100% 100%", alt: "An illustrated suitcase, shopping bag and ticket in a cobalt sky" },
];
