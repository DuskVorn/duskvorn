import SpecialistMarketplace from "@/components/SpecialistMarketplace";
export default function PrivateAviationMarketplacePage() {
  return <SpecialistMarketplace title="Private Aviation" description="Aircraft sales and private charter offers in one specialist destination, with sale and flight offers kept distinct." category="PRIVATE_AIRCRAFT" intro={["Aircraft for sale","Private charter","Empty-leg offers","Operator confirmation required"]} fields={[
    {key:"offerType",label:"Offer type",type:"select",options:["SALE","CHARTER","EMPTY_LEG"]},
    {key:"manufacturer",label:"Manufacturer"},
    {key:"minPassengers",label:"Minimum passengers",type:"number"},
    {key:"minRangeNm",label:"Minimum range (NM)",type:"number"}
  ]}/>;
}