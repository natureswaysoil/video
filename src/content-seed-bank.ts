export type SeedVariation = {
  angle: string
  title: string
  productDescription: string
  visualPrompt: string
  websiteUrl: string
  platform: string
  videoFileName?: string
  hashtags?: string[]
}

function cinematic(base: string): string {
  return `${base} Premium vertical 9:16 direct-response product ad. Exactly 4 fast scenes with continuous natural motion: 1) scroll-stopping problem close-up, 2) realistic product application (spray, drench, or pour), 3) soil/root/grass benefit close-up, 4) healthier outdoor result. Realistic outdoor footage style, shallow depth of field, handheld natural camera movement, warm sunlight, before-and-after contrast. No talking head. No static backgrounds. No script, storyboard, or large text blocks as the main visual.`
}

export const CONTENT_SEED_BANK: SeedVariation[] = [
  {
    angle: 'dog-problem-aware',
    title: 'Dog Urine Neutralizer & Lawn Revitalizer - Yellow Spot Recovery',
    productDescription: 'Yellow dog spots usually start below the surface. Nature’s Way Soil Dog Urine Neutralizer & Lawn Revitalizer helps support lawn and soil recovery where dog urine has stressed the grass. Soil-first lawn care, not a temporary green dye.',
    visualPrompt: cinematic('Close-up of yellow dog urine spot on green lawn with dog nearby, homeowner spraying product on the affected area, soil and root-zone close-up being watered, healthier recovering green grass result.'),
    websiteUrl: 'https://natureswaysoil.com/dog-urine-lawn-repair',
    platform: 'youtube,instagram,facebook',
  },
  {
    angle: 'dog-not-a-dye',
    title: 'Dog Urine Neutralizer & Lawn Revitalizer - Not a Green Dye',
    productDescription: 'This is not green paint for your lawn. Nature’s Way Soil Dog Urine Neutralizer & Lawn Revitalizer supports soil-level recovery in dog urine-stressed lawn areas with simple spot treatment use.',
    visualPrompt: cinematic('Stressed yellow lawn spot, real pump sprayer application of product, dog nearby, soil close-up, healthy grass recovery. No fake color spray or paint.'),
    websiteUrl: 'https://natureswaysoil.com/dog-urine-lawn-repair',
    platform: 'youtube,instagram,facebook',
  },
  {
    angle: 'hay-thin-pasture',
    title: 'Hay, Pasture & Lawn Fertilizer - Thin Pasture Support',
    productDescription: 'Thin pasture usually starts below the surface. Nature’s Way Soil Hay, Pasture & Lawn Fertilizer helps support grass vigor, soil biology, and better-looking pasture growth as part of a practical farm care routine.',
    visualPrompt: cinematic('Thin stressed pasture grass under sunlight, product mixed and sprayed across field or lawn, soil biology and roots close-up, thicker healthier grass result.'),
    websiteUrl: 'https://natureswaysoil.com/hay-pasture-fertilizer',
    platform: 'youtube,instagram,facebook',
  },
  {
    angle: 'hay-small-farm',
    title: 'Hay, Pasture & Lawn Fertilizer - Small Farm Grass Support',
    productDescription: 'Small farms need simple grass support. Nature’s Way Soil Hay, Pasture & Lawn Fertilizer is built for pasture, hay fields, and lawn areas where stronger soil and healthier grass matter.',
    visualPrompt: cinematic('Small farm pasture with thin areas, farmer applying product with sprayer, root-zone soil close-up, healthier forage grass moving in wind.'),
    websiteUrl: 'https://natureswaysoil.com/hay-pasture-fertilizer',
    platform: 'youtube,instagram,facebook',
  },
  {
    angle: 'lawn-thin-grass',
    title: 'Liquid Lawn Fertilizer - Thin Grass Soil Support',
    productDescription: 'Thin grass is usually a soil problem. Nature’s Way Soil Liquid Lawn Fertilizer supports stronger lawn growth from the soil up with a simple liquid routine for homeowners and landscapers.',
    visualPrompt: cinematic('Thin stressed lawn, product applied with sprayer, soil and root close-up, greener healthier grass result under sunlight.'),
    websiteUrl: 'https://natureswaysoil.com/lawn-fertilizer',
    platform: 'youtube,instagram,facebook',
  },
  {
    angle: 'lawn-sprayer-routine',
    title: 'Liquid Lawn Fertilizer - Simple Sprayer Routine',
    productDescription: 'A better lawn routine starts with the soil. Nature’s Way Soil Liquid Lawn Fertilizer is easy to mix and apply with a sprayer to support greener, stronger-looking lawns.',
    visualPrompt: cinematic('Product bottle and mixing, hose-end or pump sprayer application across lawn, root-zone soil visual, healthier grass result.'),
    websiteUrl: 'https://natureswaysoil.com/lawn-fertilizer',
    platform: 'youtube,instagram,facebook',
  },
  {
    angle: 'fruit-blooms',
    title: 'Fruit Tree Fertilizer - Blooms and Fruit Set Support',
    productDescription: 'Better fruit starts before the fruit appears. Nature’s Way Soil Fruit Tree Fertilizer helps support blooms, fruit set, root strength, and seasonal tree vigor for backyard fruit trees.',
    visualPrompt: cinematic('Fruit tree or tomato plant with weak blooms, liquid product applied as root drench, close-up of flowers and developing fruit, healthier plants with better blooms and fruit.'),
    websiteUrl: 'https://natureswaysoil.com/fruit-tree-fertilizer',
    platform: 'youtube,instagram,facebook',
  },
  {
    angle: 'fruit-root-strength',
    title: 'Fruit Tree Fertilizer - Root Strength for Backyard Trees',
    productDescription: 'Strong roots support better blooms. Nature’s Way Soil Fruit Tree Fertilizer is made for apple, peach, pear, citrus, banana, and other fruit-bearing trees as part of a regular feeding routine.',
    visualPrompt: cinematic('Backyard fruit trees, product applied around root zone, close-up of roots and blooms, healthy leaves and developing fruit.'),
    websiteUrl: 'https://natureswaysoil.com/fruit-tree-fertilizer',
    platform: 'youtube,instagram,facebook',
  },
  {
    angle: 'kelp-stress',
    title: 'Liquid Kelp - Heat and Transplant Stress Support',
    productDescription: 'Plants under heat, transplant, or seasonal stress need steady support. Nature’s Way Soil liquid kelp helps support plant resilience from the soil up.',
    visualPrompt: cinematic('Plants under heat or transplant stress with wilting leaves, liquid kelp applied as foliar spray or soil drench, close-up of healthy leaves and roots, stronger recovering plants in sunlight.'),
    websiteUrl: 'https://natureswaysoil.com',
    platform: 'youtube,instagram,facebook',
  },
  {
    angle: 'living-soil',
    title: 'Living Soil Revitalizer - Worm Castings and Biochar',
    productDescription: 'Living Soil Revitalizer combines worm castings with activated biochar to revive tired soil and support root growth.',
    visualPrompt: cinematic('Tired compacted garden soil in raised bed, applying living soil product as drench or mix, close-up of rich soil and roots, healthier plants growing in revitalized soil.'),
    websiteUrl: 'https://natureswaysoil.com',
    platform: 'youtube,instagram,facebook',
  }
]

// TEST_VIDEO_CAMPAIGN_SEEDS retained below for existing test workflows
export const TEST_VIDEO_CAMPAIGN_SEEDS: SeedVariation[] = [
  {
    angle: 'dog-urine-problem-hook',
    title: 'Dog Urine Neutralizer & Lawn Revitalizer - Yellow Spot Fix',
    productDescription: "Yellow patches and dead spots from dog urine are a sign of soil stress, not just surface damage. Nature's Way Soil Dog Urine Neutralizer & Lawn Revitalizer targets the root zone where urine stress accumulates, helping support healthier soil recovery and stronger regrowth over time.",
    visualPrompt: cinematic('Close-up of yellow dog urine spot, spray application on affected area, soil root zone, healthier recovering lawn.'),
    websiteUrl: 'https://natureswaysoil.com/dog-urine-neutralizer',
    platform: 'youtube,instagram,pinterest',
    videoFileName: 'dog-urine-neutralizer-test.mp4',
    hashtags: ['#DogLawnSpots', '#LawnCare', '#SoilFirst', '#NaturesWaySoil'],
  }
]
