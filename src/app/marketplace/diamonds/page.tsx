import SpecialistMarketplace from "@/components/SpecialistMarketplace";
export default function DiamondMarketplacePage() {
  return <SpecialistMarketplace title="Diamonds" description="A specialist diamond discovery experience with structured gemological attributes and clear certificate-verification status." category="DIAMONDS" intro={["Natural & lab-grown","4C specifications","Certificate evidence","Professional inquiries"]} fields={[
    {key:"originType",label:"Origin",type:"select",options:["NATURAL","LAB_GROWN"]},
    {key:"shape",label:"Shape",type:"select",options:["ROUND","OVAL","PRINCESS","CUSHION","EMERALD","PEAR","RADIANT","ASSCHER","MARQUISE","HEART"]},
    {key:"minCarat",label:"Carat from",type:"number"},{key:"maxCarat",label:"Carat to",type:"number"},
    {key:"colorGrade",label:"Color grade",type:"select",options:["D","E","F","G","H","I","J","K","L","M"]},
    {key:"clarityGrade",label:"Clarity",type:"select",options:["FL","IF","VVS1","VVS2","VS1","VS2","SI1","SI2","I1","I2"]}
  ]}/>;
}