import SpecialistMarketplace from "@/components/SpecialistMarketplace";
export default function AutomotiveMarketplacePage() {
  return <SpecialistMarketplace title="Automotive" description="A structured vehicle marketplace for private sellers and professional dealers, with comparable technical specifications." category="LUXURY_CARS" intro={["Vehicle specifications","Dealer & private inventory","EV and hybrid data","Saved-search foundations"]} fields={[
    {key:"make",label:"Make"},{key:"model",label:"Model"},{key:"minYear",label:"First registration from",type:"number"},{key:"maxYear",label:"First registration to",type:"number"},
    {key:"minMileage",label:"Mileage from (km)",type:"number"},{key:"maxMileage",label:"Mileage to (km)",type:"number"},
    {key:"fuelType",label:"Fuel / energy",type:"select",options:["PETROL","DIESEL","HYBRID","PLUGIN_HYBRID","ELECTRIC","LPG","CNG"]},
    {key:"transmission",label:"Transmission",type:"select",options:["MANUAL","AUTOMATIC","SEMI_AUTOMATIC"]}
  ]}/>;
}