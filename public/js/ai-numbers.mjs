/**
 * Real measurements used by the labs of the Modern AI course.
 * The word and handbook numbers come from the 300-number English word vectors that ship with macOS.
 * The network was trained on PLANTS with ai-engine.mjs: 2,250 steps at a rate of 0.25, then 750 at 0.06.
 */

/** Names of plants, the text that the small network learns from. */
export const PLANTS =
  'acacia agrimony alder alfalfa almond angelica anise apple apricot arnica artichoke ash aspen aster azalea balsam ' +
  'bamboo barley basil bay bean beech begonia bergamot betony birch blackberry bluebell borage bramble broom burdock ' +
  'buttercup calendula camellia camomile caraway cardamom carrot catnip cedar celandine celery chervil cherry chestnut chicory chive ' +
  'cinnamon clematis clove clover comfrey coriander cornflower cowslip cranberry crocus cumin currant cypress daffodil dahlia daisy ' +
  'dandelion dill dock elder elderberry elm endive fennel fern fescue feverfew fig flax foxglove freesia garlic ' +
  'gentian geranium ginger ginseng goldenrod gooseberry gorse grape hawthorn hazel heather hellebore hemlock hemp henbane holly ' +
  'hollyhock honeysuckle hops horehound horseradish hyacinth hyssop iris ivy jasmine juniper kale laburnum larch larkspur laurel ' +
  'lavender leek lemon lettuce lichen lilac lily lime linden liquorice lobelia lotus lovage lupin magnolia mallow ' +
  'mandrake maple marigold marjoram marrow meadowsweet medlar melon milkweed mint mistletoe monkshood moss mugwort mulberry mullein ' +
  'mustard myrtle narcissus nasturtium nettle nightshade nutmeg oak oat oleander olive onion orchid oregano pansy parsley ' +
  'parsnip pear peony pepper peppermint periwinkle petunia pine pimpernel plantain plum poplar poppy primrose quince radish ' +
  'ragwort raspberry rhubarb rose rosemary rowan rue rye saffron sage samphire sandalwood savory saxifrage sedge sesame ' +
  'sloe snapdragon snowdrop sorrel spearmint speedwell spelt spruce strawberry sunflower sycamore tansy tarragon thistle thyme tulip ' +
  'turmeric turnip valerian verbena vetch vine violet walnut watercress wheat willow wisteria witchhazel woodbine woodruff wormwood ' +
  'yarrow yew';

/** Names of stars from Arabic, a new style to fine-tune on, and others that training never sees. */
export const STARS = 'aldebaran alcor algol altair alhena alphard alnitak alnilam';
export const OTHER_STARS = 'alkaid alioth almach albireo algenib algieba alderamin alcyone alphecca alrescha aludra alula';

export const PLANT_NET = {
  scales: [0.021215, 0.012932, 0.0110385, 0.0104039, 0.00904547],
  numbers:
    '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',
};

/**
 * Thirty words and where they stand once their 300 numbers are flattened to a map of 360 by 312.
 * `near` holds the true closeness of every pair, in hundredths: near[later word][earlier word].
 */
export const WORD_MAP = {
  words: [
    ['kitten', 64, 102], ['cat', 83, 123], ['dog', 70, 144], ['puppy', 44, 123], ['bread', 182, 58],
    ['soup', 177, 16], ['cheese', 193, 37], ['cake', 181, 79], ['refund', 47, 296], ['invoice', 32, 254],
    ['receipt', 54, 275], ['cash', 81, 254], ['rain', 307, 280], ['snow', 311, 238], ['storm', 296, 259],
    ['guitar', 324, 121], ['violin', 323, 79], ['piano', 311, 100], ['doctor', 179, 275], ['nurse', 191, 254],
    ['hospital', 191, 296], ['hammer', 257, 162], ['saw', 242, 192], ['nail', 277, 183], ['lamp', 219, 125],
    ['candle', 212, 104], ['happy', 153, 160], ['glad', 135, 185], ['sad', 170, 181], ['angry', 178, 202],
  ],
  near: [
    [],
    [79],
    [64, 74],
    [71, 66, 69],
    [19, 24, 22, 20],
    [13, 14, 16, 14, 62],
    [21, 21, 27, 22, 67, 62],
    [25, 27, 28, 26, 63, 47, 53],
    [4, 9, 13, 15, 12, 11, 8, 15],
    [5, 6, 11, 11, 12, 12, 13, 18, 53],
    [7, 15, 19, 18, 16, 14, 15, 19, 55, 55],
    [9, 9, 14, 18, 19, 14, 12, 19, 40, 35, 51],
    [19, 17, 17, 18, 16, 11, 15, 14, 15, 7, 14, 16],
    [15, 15, 23, 14, 19, 15, 24, 21, 23, 13, 22, 18, 64],
    [21, 20, 18, 17, 13, 13, 15, 15, 17, 6, 12, 11, 72, 63],
    [18, 22, 19, 19, 19, 26, 20, 21, 12, 18, 15, 19, 13, 18, 14],
    [9, 17, 12, 14, 21, 21, 19, 24, 9, 16, 15, 14, 9, 15, 8, 69],
    [15, 21, 14, 19, 16, 16, 16, 24, 8, 12, 9, 14, 12, 15, 10, 70, 76],
    [19, 21, 21, 18, 12, 19, 14, 15, 18, 19, 23, 24, 16, 10, 19, 17, 23, 13],
    [20, 19, 19, 18, 17, 16, 16, 18, 9, 18, 19, 19, 19, 12, 28, 21, 18, 17, 70],
    [20, 22, 22, 22, 16, 16, 17, 14, 13, 16, 20, 25, 28, 20, 29, 13, 12, 11, 60, 61],
    [10, 13, 17, 12, 10, 14, 17, 11, 11, 9, 12, 23, 21, 29, 25, 32, 25, 24, 13, 14, 15],
    [19, 26, 28, 19, 17, 21, 22, 20, 8, 12, 17, 23, 25, 31, 30, 26, 26, 23, 21, 27, 25, 54],
    [21, 27, 27, 24, 19, 16, 25, 22, 8, 5, 13, 16, 14, 16, 18, 21, 22, 21, 28, 23, 17, 47, 38],
    [22, 27, 16, 23, 13, 22, 20, 21, 14, 18, 17, 22, 17, 18, 17, 21, 24, 30, 18, 16, 18, 25, 36, 26],
    [18, 21, 20, 22, 27, 25, 24, 39, 11, 10, 16, 19, 16, 14, 15, 23, 26, 30, 21, 18, 17, 21, 27, 25, 59],
    [35, 41, 39, 33, 27, 25, 29, 38, 23, 19, 25, 29, 25, 28, 26, 23, 26, 22, 31, 26, 22, 22, 35, 32, 25, 37],
    [30, 34, 38, 31, 16, 18, 20, 24, 17, 12, 22, 20, 25, 28, 23, 19, 25, 21, 30, 25, 20, 25, 30, 28, 24, 27, 66],
    [29, 34, 33, 32, 17, 18, 18, 26, 12, 7, 15, 22, 18, 19, 23, 23, 26, 25, 30, 20, 16, 19, 28, 32, 20, 31, 61, 58],
    [24, 30, 31, 26, 18, 14, 17, 18, 23, 15, 20, 23, 19, 21, 25, 15, 13, 10, 26, 28, 29, 32, 40, 25, 19, 23, 47, 45, 54],
  ],
  /** Closeness of a word that is not on the map, in the order of `words`. */
  feline: [74, 81, 66, 65, 20, 17, 20, 29, 6, 6, 6, 8, 12, 15, 13, 18, 18, 23, 21, 19, 17, 10, 17, 23, 25, 19, 28, 22, 31, 24],
};

/** A shop's handbook, and questions about it. The numbers are products between lines, and between questions and lines. */
export const HANDBOOK = {
  lines: [
    'Orders ship within two working days.',
    'Parcels to the islands take a week longer.',
    'Unworn boots can be returned within 30 days.',
    'Boots made to measure cannot be returned.',
    'A refund goes back to the same card.',
    'It arrives five days after we receive the boots.',
    'Every boot has a warranty of two years.',
    'The warranty covers stitching and soles.',
    'It does not cover worn laces or water damage.',
    'The workshop is closed on Sundays.',
  ],
  questions: [
    'Can I return my boots?',
    'How long does a refund take to arrive?',
    'Does the warranty cover water damage?',
    'Do you offer a student discount?',
    'Do you sell umbrellas?',
    'Can I pay with bitcoin?',
  ],
  between: [
    [14.71],
    [9.33, 10.45],
    [9.8, 7.86, 11.28],
    [6.73, 5.87, 7.34, 7.22],
    [7.4, 6.65, 6.5, 5.21, 10.24],
    [8.82, 7.51, 8.87, 6.22, 6.62, 10.64],
    [9.11, 7.25, 8.02, 5.65, 6.89, 7.71, 10.09],
    [4.25, 3.47, 4.44, 3.08, 3.74, 4.03, 5.28, 6.65],
    [7.02, 6.03, 7.02, 5.28, 5.41, 6.24, 6.62, 5.69, 9.96],
    [2.86, 2.1, 2.27, 1.69, 1.67, 1.81, 2.11, 1.38, 1.92, 2.45],
  ],
  asked: [
    [2.76, 2.69, 3.84, 3.15, 2.84, 3.52, 2.9, 1.92, 2.92, 0.62],
    [6.75, 6.57, 5.99, 4.85, 6.53, 6.29, 5.83, 2.81, 4.65, 1.68],
    [5.59, 4.84, 4.22, 3.27, 4.2, 4.14, 5.26, 4.52, 6.81, 1.48],
    [3.87, 3.75, 3.12, 2.62, 3.74, 3.7, 3.79, 2.32, 2.67, 1.3],
    [2.78, 2.61, 2.37, 1.79, 2.35, 2.31, 2.39, 1.46, 2.24, 0.71],
    [2.52, 2.41, 1.98, 1.51, 2.93, 2.2, 2.17, 1.18, 1.87, 0.63],
  ],
  lengths: [1.57, 2.76, 2.67, 2.27, 1.51, 1.6],
};
