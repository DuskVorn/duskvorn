import SpecialistMarketplace from "@/components/SpecialistMarketplace";
export default function RealEstateMarketplacePage() {
  return <SpecialistMarketplace title="Real Estate" description="Property discovery for buying and renting, with comparable area, room and property-type data." category="LUXURY_REAL_ESTATE" intro={["Buy or rent","Property specifications","Floor plans & virtual tours","Viewing workflow foundation"]} fields={[
    {key:"transactionType",label:"Transaction",type:"select",options:["SALE","RENT"]},
    {key:"propertyType",label:"Property type",type:"select",options:["APARTMENT","HOUSE","VILLA","PENTHOUSE","LAND","COMMERCIAL","PARKING","OTHER"]},
    {key:"minRooms",label:"Minimum rooms",type:"number"},{key:"minLivingArea",label:"Living area from (m²)",type:"number"}
  ]}/>;
}