import { eq } from "drizzle-orm";
import { drizzleDb } from "../../database/database";
import { gameTypes, traitValues, traits } from "../../drizzle/schema/schema";

import { GameType } from "../../types/headToHead";
import { valuesToCategory } from "./traitValues";

export async function areTraitCategoriesAndValuesDefined() {
  try {
    const traitCategories = await verifyAndReturnTraitCategories();

    console.log("trait categories set up correctly");

    const areValidTraitValues = await getAreValidTraitValues(traitCategories);

    if (!areValidTraitValues) throw "trait_values are invalid";
  } catch (e) {
    console.error(
      "something went wrong creating/checking trait categories:",
      e
    );
    throw e;
  }
}

async function verifyAndReturnTraitCategories(): Promise<TraitCategoryId> {
  let allTraitTypes = await drizzleDb.query.traits.findMany();

  if (allTraitTypes.length === 0) {
    for (let i = 0; i < NUMBER_OF_TRAIT_CATEGORIES; i++) {
      const traitCategory = TRAIT_CATEGORIES[i];
      if (traitCategory)
        await drizzleDb.insert(traits).values({ traitType: traitCategory });
    }
    allTraitTypes = await drizzleDb.query.traits.findMany();
  }

  const areDistinctTraitCategories =
    getAreDistinctTraitCategories(allTraitTypes);
  if (!areDistinctTraitCategories) throw "trait categories mismatched";

  const traitCategories: TraitCategoryId = {
    Background: 0,
    Clothes: 0,
    Expression: 0,
    Hair: 0,
    Helmet: 0,
    Honorary: 0,
    Status: 0,
  };

  allTraitTypes.forEach((traitCat) => {
    let traitCategory = traitCat.traitType;
    if (isTraitCategory(traitCategory))
      traitCategories[traitCategory] = traitCat.id;
  });

  return traitCategories;
}

function getAreDistinctTraitCategories(
  _allTraitTypes: TraitCategoryRecordArray_Untyped
): _allTraitTypes is TraitCategoryRecordArray {
  if (_allTraitTypes.length !== NUMBER_OF_TRAIT_CATEGORIES) return false;

  const TRAIT_CATEGORIES_COPY = structuredClone(TRAIT_CATEGORIES).sort(
    function (a, b) {
      if (a < b) {
        return -1;
      }
      if (a > b) {
        return 1;
      }
      return 0;
    }
  );

  _allTraitTypes.sort(function (a, b) {
    if (a.traitType < b.traitType) {
      return -1;
    }
    if (a.traitType > b.traitType) {
      return 1;
    }
    return 0;
  });

  const areGameTypesMismatched = TRAIT_CATEGORIES_COPY.some(
    (traitType, idx) => {
      const type = _allTraitTypes[idx];
      traitType !== (type && type.traitType);
    }
  );

  if (areGameTypesMismatched) return false;

  return true;
}

interface TraitCategoryId {
  Background: number;
  Clothes: number;
  Expression: number;
  Hair: number;
  Helmet: number;
  Honorary: number;
  Status: number;
}

type TraitCategoryRecordArray = {
  id: number;
  traitType: TraitCategory;
}[];

type TraitCategoryRecordArray_Untyped = {
  id: number;
  traitType: string;
}[];

const TRAIT_CATEGORIES: TraitCategory[] = [
  "Background",
  "Hair",
  "Clothes",
  "Helmet",
  "Expression",
  "Status",
  "Honorary",
];
const NUMBER_OF_TRAIT_CATEGORIES = TRAIT_CATEGORIES.length;

type TraitCategory =
  | "Background"
  | "Clothes"
  | "Expression"
  | "Hair"
  | "Helmet"
  | "Honorary"
  | "Status";

function isTraitCategory(_str: string): _str is TraitCategory {
  return (
    _str === "Background" ||
    _str === "Clothes" ||
    _str === "Expression" ||
    _str === "Hair" ||
    _str === "Helmet" ||
    _str === "Honorary" ||
    _str === "Status"
  );
}

async function getAreValidTraitValues(
  _traitCategories: TraitCategoryId
): Promise<boolean> {
  let traitVals = await drizzleDb
    .select()
    .from(traitValues)
    .innerJoin(traits, eq(traitValues.traitId, traits.id));

  let totalValues = 0;

  for (const category in valuesToCategory) {
    totalValues += Object.keys(valuesToCategory[category]).length;
  }

  if (traitVals.length === 0) {
    for (const _category in valuesToCategory) {
      if (isTraitCategory(_category)) {
        let categoryValues = Object.keys(valuesToCategory[_category]);

        console.log("categoryValues:", categoryValues);

        for (let i = 0; i < categoryValues.length; i++) {
          await drizzleDb.insert(traitValues).values({
            value: categoryValues[i],
            traitId: _traitCategories[_category],
          });
        }
      }
    }
    traitVals = await drizzleDb
      .select()
      .from(traitValues)
      .innerJoin(traits, eq(traitValues.traitId, traits.id));
  }

  if (totalValues !== traitVals.length) return false;

  const doTraitValuesClash = traitVals.some((val) => {
    valuesToCategory[val.traits.traitType][val.trait_values.value] !==
      val.traits.traitType;
  });

  if (doTraitValuesClash) return false;
  return true;
}
