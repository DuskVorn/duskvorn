import SpecialistMarketplace from "@/components/SpecialistMarketplace";
export default function DiamondMarketplacePage() {
  return <SpecialistMarketplace category="DIAMONDS" fields={[
    {key:"originType",label:"origin",type:"select",options:["NATURAL","LAB_GROWN"]},
    {key:"shape",label:"shape",type:"select",options:["ROUND","OVAL","PRINCESS","CUSHION","EMERALD","PEAR","RADIANT","ASSCHER","MARQUISE","HEART"]},
    {key:"minCarat",label:"carat",type:"number"},{key:"maxCarat",label:"carat",type:"number"},
    {key:"colorGrade",label:"colorGrade",type:"select",options:["D","E","F","G","H","I","J","K","L","M"]},
    {key:"clarityGrade",label:"clarityGrade",type:"select",options:["FL","IF","VVS1","VVS2","VS1","VS2","SI1","SI2","I1","I2"]}
  ]}/>;
}