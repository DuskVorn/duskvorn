import SpecialistMarketplace from "@/components/SpecialistMarketplace";
export default function PrivateAviationMarketplacePage() {
  return <SpecialistMarketplace category="PRIVATE_AIRCRAFT" fields={[
    {key:"offerType",label:"Offer type",type:"select",options:["SALE","CHARTER","EMPTY_LEG"]},
    {key:"manufacturer",label:"Manufacturer"},
    {key:"minPassengers",label:"Minimum passengers",type:"number"},
    {key:"minRangeNm",label:"Minimum range (NM)",type:"number"}
  ]}/>;
}