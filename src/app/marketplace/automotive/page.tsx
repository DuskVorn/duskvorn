import SpecialistMarketplace from "@/components/SpecialistMarketplace";
import type { SpecialistCopyKey } from "@/lib/marketplace-specialist-translations";
export default function AutomotiveMarketplacePage() {
  return <SpecialistMarketplace category="LUXURY_CARS" fields={[
    {key:"make",label:"make"},{key:"model",label:"model"},{key:"minYear",label:"registrationYear",type:"number"},{key:"maxYear",label:"registrationYear",type:"number"},
    {key:"minMileage",label:"mileage",type:"number"},{key:"maxMileage",label:"mileage",type:"number"},
    {key:"fuelType",label:"fuel",type:"select",options:["PETROL","DIESEL","HYBRID","PLUGIN_HYBRID","ELECTRIC","LPG","CNG"]},
    {key:"transmission",label:"transmission",type:"select",options:["MANUAL","AUTOMATIC","SEMI_AUTOMATIC"]}
  ]}/>;
}