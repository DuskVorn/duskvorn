import SpecialistMarketplace from "@/components/SpecialistMarketplace";
export default function PrivateAviationMarketplacePage() {
  return <SpecialistMarketplace category="PRIVATE_AIRCRAFT" fields={[
    {key:"offerType",label:"offerType",type:"select",options:["SALE","CHARTER","EMPTY_LEG"]},
    {key:"manufacturer",label:"manufacturer"},
    {key:"minPassengers",label:"passengerCapacity",type:"number"},
    {key:"minRangeNm",label:"range",type:"number"}
  ]}/>;
}