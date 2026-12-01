import type {Atlas,Part} from './anatomy';

export type RegionId = 'head'|'neck'|'trunk'|'upper-limb'|'lower-limb';
export const REGIONS: {id:RegionId;name:string;short:string}[] = [
 {id:'head',name:'Head',short:'Head'},
 {id:'neck',name:'Neck',short:'Neck'},
 {id:'trunk',name:'Trunk',short:'Trunk'},
 {id:'upper-limb',name:'Upper limbs',short:'Arms'},
 {id:'lower-limb',name:'Lower limbs',short:'Legs'},
];
export const ALL_REGIONS:RegionId[] = REGIONS.map(r=>r.id);

/** FMA groups shipped with BodyParts3D that name a body region. They are partial, so geometry fills the gaps. */
const CONCEPT_REGIONS:[RegExp,RegionId][] = [
 [/^(right |left )?(free )?upper limb$/,'upper-limb'],
 [/^muscle of (free )?upper limb$/,'upper-limb'],
 [/^(right |left )?pectoral girdle$/,'upper-limb'],
 [/^(right |left )?(free )?lower limb$/,'lower-limb'],
 [/^muscle of (free )?lower limb$/,'lower-limb'],
];
/** Checked first: keep the whole thoracolumbar spine, ribs and bony pelvis in the trunk for spinal and pelvic work. */
const TRUNK_FIRST=/\b(thoracic vertebra|lumbar vertebra|sacrum|sacral|coccyx|coccygeal|hip bone|rib|costal cartilage|sternum|manubrium|xiphoid)\b/;
const NAME_RULES:[RegExp,RegionId][] = [
 [/\b(tooth|gingiva|tongue|mandible|maxilla|palate|palatine|sublingual|submandibular|parotid|masseter|temporalis|buccinator|lip|chin)\b|gloss|pterygoid/,'head'],
 [/\bcervical\b|^atlas$|\baxis\b|\bhyoid\b|\blaryn|\bthyroid cartilage|\bcricoid|\bpharyn|\bepiglott/,'neck'],
 [/\b(clavicle|scapula|humerus|radius|ulna|carpal|metacarpal|hand|finger|thumb|forearm|arm|brachial|brachii|axillary|deltoid|supraspinatus|infraspinatus|teres|subscapularis|cubital|palmar|thenar|hypothenar|pollicis|wrist|elbow|shoulder)\b/,'upper-limb'],
 [/\b(femur|femoral|patella|tibia|tibial|fibula|fibular|tarsal|metatarsal|calcaneus|talus|foot|toe|hallucis|thigh|leg|knee|ankle|popliteal|gastrocnemius|soleus|plantar|saphenous|sartorius|gracilis|quadriceps|vastus|rectus femoris|adductor (longus|brevis|magnus)|semitendinosus|semimembranosus|biceps femoris|gluteus|gluteal|piriformis|obturator externus|tensor fasciae latae|iliotibial|sciatic|peroneal|navicular|cuboid|cuneiform)\b/,'lower-limb'],
];
// Heights in metres, measured on the BodyParts3D adult male (feet at y=0, vertex ~1.73).
const HEAD_FLOOR=1.53, NECK_FLOOR=1.43, LIMB_LATERAL=.15, LOWER_LIMB_CEILING=.78;

function byGeometry(p:Part):RegionId{
 const cx=(p.bounds[0][0]+p.bounds[1][0])/2, cy=(p.bounds[0][1]+p.bounds[1][1])/2;
 if(Math.abs(cx)>LIMB_LATERAL&&cy>LOWER_LIMB_CEILING-.08)return 'upper-limb';
 if(cy<LOWER_LIMB_CEILING)return 'lower-limb';
 if(cy>=HEAD_FLOOR)return 'head';
 if(cy>=NECK_FLOOR)return 'neck';
 return 'trunk';
}

/** Assign every source mesh to exactly one body region. */
export function classifyRegions(atlas:Atlas):Map<string,RegionId>{
 const fromConcepts=new Map<string,RegionId>();
 for(const c of atlas.concepts){const name=c.name.toLowerCase();const hit=CONCEPT_REGIONS.find(([re])=>re.test(name));if(hit)for(const id of c.elements)fromConcepts.set(id,hit[1]);}
 const regions=new Map<string,RegionId>();
 for(const p of atlas.parts){
  const name=p.name.toLowerCase(),geometric=byGeometry(p);
  if(TRUNK_FIRST.test(name)){regions.set(p.id,'trunk');continue;}
  let region=fromConcepts.get(p.id)??NAME_RULES.find(([re])=>re.test(name))?.[1]??geometric;
  // Names such as "brachial plexus" or "gluteal" can sit on the trunk side; trust geometry when it clearly disagrees.
  if(region==='upper-limb'&&geometric==='trunk'&&Math.abs((p.bounds[0][0]+p.bounds[1][0])/2)<.06)region='trunk';
  if(region==='upper-limb'&&(p.bounds[0][1]+p.bounds[1][1])/2<.6)region=geometric;
  if(region==='lower-limb'&&(p.bounds[0][1]+p.bounds[1][1])/2>1.05)region=geometric;
  if(region==='neck'&&geometric==='lower-limb')region=geometric;
  regions.set(p.id,region);
 }
 return regions;
}
