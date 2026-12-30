import SpecialistMarketplace from "@/components/SpecialistMarketplace";
export default function RealEstateMarketplacePage() {
  return <SpecialistMarketplace category="LUXURY_REAL_ESTATE" fields={[
    {key:"transactionType",label:"transaction",type:"select",options:["SALE","RENT"]},
    {key:"propertyType",label:"propertyType",type:"select",options:["APARTMENT","HOUSE","VILLA","PENTHOUSE","LAND","COMMERCIAL","PARKING","OTHER"]},
    {key:"minRooms",label:"rooms",type:"number"},{key:"minLivingArea",label:"livingArea",type:"number"}
  ]}/>;
}