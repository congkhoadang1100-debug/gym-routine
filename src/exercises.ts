// The starter library. One line per exercise:
// id | name | muscle | equipment | YouTube id | clip start | clip end | channel | cues (;) | other names (,)
export type Clip = { yt: string; s: number; e: number; by?: string };
export type Exercise = {
  id: string;
  name: string;
  muscle: Muscle;
  gear: string;
  cues: string[];
  aka: string[];
  clip: Clip | null;
  custom?: boolean;
  u?: number;
};

export const MUSCLES = ["Chest", "Back", "Legs", "Shoulders", "Arms", "Core", "Cardio"] as const;
export type Muscle = (typeof MUSCLES)[number];

const P = "PureGym";
const R = "Renaissance Periodization";
const T = `
bench-press|Barbell bench press|Chest|Barbell|CjHIKDQ4RQo|0|15|P|Shoulder blades pulled back and down;Bar touches mid chest, elbows about 45° out|bench press,bench,flat bench,bb bench
incline-db-press|Incline dumbbell press|Chest|Dumbbell|oZVCBM9f8Eo|0|15|P|Bench at about 30°;Press up and slightly in, no clanging at the top|incline press,incline db press,incline dumbbell bench press
db-bench-press|Dumbbell bench press|Chest|Dumbbell|AduT4Eq-iP0|0|15|P|Lower until your elbows pass the bench;Keep wrists stacked over elbows|db bench,db press,dumbbell press,dumbbell chest press
incline-bench|Incline barbell bench press|Chest|Barbell|2jFFCy8JBU8|0|15|P|Bar comes down to the upper chest;Keep your feet planted|incline bench,incline bench press
push-up|Push-up|Chest|Bodyweight|Env8gAr_QnE|0|16|P|Straight line from head to heels;Chest nearly touches the floor|push up,pushups,push ups,press up,press ups
cable-fly|Cable fly|Chest|Cable|QcTcWpkn_bw|0|15|P|Soft bend in the elbows the whole way;Hug forward until your hands meet|cable crossover,fly,flys,cable flyes
chest-fly-machine|Chest fly machine|Chest|Machine|eGjt4lk6g34|0|15|P|Handles level with your chest;Open slowly, don't let the weight drop|pec deck,machine fly,pec fly
chest-dip|Chest dip|Chest|Bodyweight|2HYAeF6o7Bc|0|11.5|P|Lean forward slightly;Stop when your shoulders reach elbow height|dip,dips,chest dips
chest-press-machine|Chest press machine|Chest|Machine|CIykDiF4sfg|0|15|P|Set the seat so handles meet mid chest;Keep your back on the pad|machine chest press,seated chest press,machine press
deadlift|Deadlift|Back|Barbell|GxsLrTzyGUU|22|48|P|Bar over mid foot, shins close;Push the floor away and keep the bar touching your legs|barbell deadlift,conventional deadlift
pull-up|Pull-up|Back|Bodyweight|PHdHnZcbsB8|0|10.5|P|Start from a dead hang;Drive elbows down to your ribs|pull up,pullups,pull ups,chin up
assisted-pull-up|Assisted pull-up|Back|Machine|wFj808u2HWU|28|48|P|More weight on the stack means more help;Control the way down|assisted pull up,machine pull up
lat-pulldown|Lat pulldown|Back|Cable|JGeRYIZdojU|0|13|P|Pull to the upper chest, not behind the neck;Don't rock back to move the weight|pulldown,lat pull down,pull down
barbell-row|Barbell bent-over row|Back|Barbell|FsK19s8eGFs|0|11.5|P|Hinge forward with a flat back;Pull the bar to your belly button|barbell row,bent over row,bb row,row
cable-row|Seated cable row|Back|Cable|lJoozxC0Rns|0|15|P|Sit tall and keep your torso still;Squeeze shoulder blades at the end|cable row,seated row,low row
db-row|One-arm dumbbell row|Back|Dumbbell|ZRSGpBUVcNw|0|10|P|Pull toward your hip, not your armpit;Keep your hips square to the floor|dumbbell row,db row,single arm row,single arm dumbbell row
incline-row|Chest-supported row|Back|Dumbbell|Nx0TzjgsI-0|0|15|P|Chest stays on the bench;Let your arms hang fully between reps|incline dumbbell row,chest supported row
t-bar-row|T-bar row|Back|Barbell|hYo72r8Ivso|0|10.5|P|Flat back, knees soft;Pull into your lower chest|t bar row,landmine row
back-raise|45° back extension|Back|Machine|5_ejbGfdAQE|0|10.5|R|Pad sits just under your hip bones;Stop when your body is in a straight line|back extension,hyperextension,back raise
straight-arm-pulldown|Straight-arm pulldown|Back|Cable|ey9Fv3FGrRg|0|10.5|P|Arms almost straight throughout;Sweep the bar down to your thighs|straight arm pulldown,lat pullover
overhead-press|Barbell overhead press|Shoulders|Barbell|Y0Bxr57uPbk|0|15|P|Squeeze your glutes, ribs down;Move your head through once the bar passes it|overhead press,ohp,military press,shoulder press,barbell shoulder press
db-shoulder-press|Seated dumbbell shoulder press|Shoulders|Dumbbell|TsduLWuhlFM|0|10.5|P|Start with dumbbells at ear height;Press up without arching your back|dumbbell shoulder press,db shoulder press,seated shoulder press
shoulder-press-machine|Shoulder press machine|Shoulders|Machine|GcY6TZxfS0k|0|10|P|Handles start level with your shoulders;Stop just short of locking out|machine shoulder press
lateral-raise|Dumbbell lateral raise|Shoulders|Dumbbell|z-kOn7flIZg|0|15|P|Lead with your elbows;Stop at shoulder height|lateral raise,side raise,lat raise,lateral raises
cable-lateral-raise|Cable lateral raise|Shoulders|Cable|Z5FA9aq3L6A|0|15|P|Cable runs behind or in front of you at hip height;Slow on the way down|cable side raise
face-pull|Cable face pull|Shoulders|Cable|0Po47vvj9g4|0|15|P|Rope at face height;Finish with your hands beside your ears|face pull,face pulls
reverse-fly-machine|Reverse fly machine|Shoulders|Machine|5YK4bgzXDp0|0|12|R|Chest stays on the pad;Think wide, not back|reverse pec deck,rear delt fly,rear delt machine
front-raise|Dumbbell front raise|Shoulders|Dumbbell|zkP0MsTcIVU|0|15|P|Lift to eye level, no higher;Don't swing from the hips|front raise
shrug|Barbell shrug|Shoulders|Barbell|larn3Asl6oM|0|10|P|Straight up and down, no rolling;Hold the top for a second|shrugs,shrug
back-squat|Barbell back squat|Legs|Barbell|rrJIyZGlK8c|0|23|P|Brace before you go down;Knees follow the line of your toes|squat,squats,back squat,barbell squat
front-squat|Barbell front squat|Legs|Barbell|Q1Ypb8ZNzI4|0|13.5|P|Elbows high so the bar rests on your shoulders;Stay as upright as you can|front squat
goblet-squat|Goblet squat|Legs|Dumbbell|zBV3ceGyAxw|0|21.5|P|Hold the weight tight to your chest;Elbows go inside your knees|goblet squats
leg-press|Leg press|Legs|Machine|q4W4_VJbKW0|0|10|P|Lower back stays on the pad;Don't lock your knees at the top|45 degree leg press
romanian-deadlift|Romanian deadlift|Legs|Dumbbell|zU-f6DMCdAI|0|21|P|Push your hips back, small knee bend;Stop when you feel your hamstrings stretch|rdl,romanian deadlifts,stiff leg deadlift
bulgarian-split-squat|Bulgarian split squat|Legs|Bodyweight|TEXl2b3__S4|0|15|P|Most of your weight on the front foot;Drop straight down|split squat,bulgarian
walking-lunge|Walking lunge|Legs|Bodyweight|mAgbXQdd4LM|0|14|P|Long step, both knees to about 90°;Push through the front heel|lunge,lunges,walking lunges
leg-extension|Leg extension|Legs|Machine|4ZDm5EbiFI8|0|13.5|P|Line your knees up with the machine's pivot;Pause at the top|leg extensions,quad extension
lying-leg-curl|Lying leg curl|Legs|Machine|SbSNUXPRkc8|0|15|P|Hips stay down on the pad;Lower slower than you lift|leg curl,hamstring curl,prone leg curl
seated-leg-curl|Seated leg curl|Legs|Machine|Orxowest56U|0|9.5|R|Thigh pad snug so you don't lift off;Curl all the way under|seated hamstring curl
hack-squat|Hack squat|Legs|Machine|scs5XcsZuc8|0|24.5|P|Shoulders and back flat on the pad;Go as deep as your heels stay down|hack squat machine
hip-thrust|Barbell hip thrust|Legs|Barbell|aweBS7K71l8|0|16|P|Upper back on the bench, chin tucked;Finish with shins vertical and hips level|hip thrust,hip thrusts
glute-bridge|Glute bridge|Legs|Bodyweight|tqp5XQPpTxY|0|21|P|Push through your heels;Squeeze at the top without arching|bridge
calf-raise|Standing calf raise|Legs|Bodyweight|Zep-wKHWkNM|0|14.5|P|Full stretch at the bottom;Pause on your toes|calf raise,calf raises,calves
seated-calf-raise|Seated calf raise|Legs|Machine|3ZRe_QpvRPg|0|15|P|Pad just above your knees;Slow stretch each rep|seated calf raises
hip-adduction|Hip adduction machine|Legs|Machine|CjAVezAggkI|0|15|P|Sit upright against the pad;Close smoothly, open slowly|adductor,adduction,inner thigh
hip-abduction|Hip abduction machine|Legs|Machine|G_8LItOiZ0Q|0|15|P|Push out through your knees;Don't let the stack slam|abductor,abduction,outer thigh
barbell-curl|Barbell curl|Arms|Barbell|N5x5M1x1Gd0|0|10.5|P|Elbows pinned to your sides;No swinging|bicep curl,biceps curl,curl,ez bar curl
dumbbell-curl|Dumbbell curl|Arms|Dumbbell|MtXdEcW3Eog|0|28|P|Turn your palms up as you lift;Lower all the way|db curl,dumbbell bicep curl
hammer-curl|Hammer curl|Arms|Dumbbell|B4RznoFvTl4|0|20|P|Palms face each other;Keep your upper arms still|hammer curls
preacher-curl|Preacher curl|Arms|Barbell|Zbs3ko8ycyg|0|19|P|Armpits snug over the pad;Don't drop into the bottom|preacher curls
cable-curl|Cable curl|Arms|Cable|GNlopToAZyg|0|20|P|Step back so the cable stays tight;Elbows stay put|cable bicep curl
triceps-pushdown|Triceps pushdown|Arms|Cable|LXkCrxn3caQ|0|15.5|P|Elbows tucked in;Straighten fully, then control it up|tricep pushdown,pushdown,rope pushdown,cable pushdown
skull-crusher|Skull crusher|Arms|Dumbbell|sDxcKjCqXAo|0|26|P|Upper arms stay still;Lower beside your forehead|skull crushers,skullcrusher,lying triceps extension
overhead-triceps|Overhead cable triceps extension|Arms|Cable|1u18yJELsh0|0|10.5|R|Elbows point forward;Feel the stretch behind your head|overhead extension,overhead tricep extension,overhead triceps extension
plank|Plank|Core|Bodyweight|q4rDeHYMcIg|0|11.5|P|Squeeze your glutes and brace;Don't let your hips sag|planks
side-plank|Side plank|Core|Bodyweight|Oe9Tp9SvTCE|0|18|P|Elbow right under your shoulder;Lift your hips high|side planks
hanging-leg-raise|Hanging leg raise|Core|Bodyweight|Yrtvs-nEnk0|0|10.5|P|Curl your pelvis up;Don't swing|leg raise,leg raises,hanging leg raises
cable-crunch|Cable crunch|Core|Cable|6GMKPQVERzw|0|9|R|Bring your ribs to your hips;Hips stay still|rope crunch,crunch,crunches
dead-bug|Dead bug|Core|Bodyweight|9RK9UUgKIQE|0|10.5|P|Lower back pressed into the floor;Opposite arm and leg move together|deadbug,dead bugs
kettlebell-swing|Kettlebell swing|Cardio|Kettlebell|1FjAoO5McVI|0|19|P|Snap your hips, don't squat;Arms just guide the bell|kb swing,kettlebell swings
treadmill|Treadmill|Cardio|Machine|HxsFneJFM2c|33|40|P|Start slow and build speed;Look ahead, not at your feet|running,run,jog
rowing-machine|Rowing machine|Cardio|Machine|6_eLpWiNijE|31|49|P|Legs, then back, then arms;Reverse that order going forward|rower,rowing,erg
stationary-bike|Stationary bike|Cardio|Machine|NwwDBARCGgo|44|49|P|Slight knee bend at the bottom of the pedal;Keep your shoulders relaxed|bike,cycling,spin bike`;

export const LIBRARY: Exercise[] = T.trim()
  .split("\n")
  .map((line) => {
    const [id, name, muscle, gear, yt, s, e, by, cues, aka] = line.split("|");
    return {
      id,
      name,
      muscle: muscle as Muscle,
      gear,
      cues: cues.split(";"),
      aka: aka.split(","),
      clip: { yt, s: +s, e: +e, by: by === "R" ? R : P },
    };
  });
