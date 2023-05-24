import { Alchemy, Network, OwnedNft, OwnedNftsResponse } from "alchemy-sdk";
import { env_Vars } from "../../config/config";
import { VitoshiNft } from "../../types/nfts";

const testContract = {
  network: Network.ETH_SEPOLIA,
  networkId: 11155111,
  address: "0x2abf1a25a88be48c56e1c6575b59e03642ab1949",
  testUserAddress: "0xb8fa673cB7D3887A3DB45e02D2e5a4DE24beb8e8",
};

const mainContract = {
  network: Network.ETH_MAINNET,
  networkId: 1,
  address: "0xf1d13912b5E7cccd1499FbBa2FDecaa27D759b08",
  testUserAddress: "0xBc9DeD82a64637EDdFdFdCeC5fc59d4a77cf03D8",
};

const alchemyConfig = {
  apiKey: env_Vars.Alchemy.API_KEY,
  network: testContract.network,
};
const alchemy = new Alchemy(alchemyConfig);

// Fetch all Vitoshi nfts owned by the user, even the ones that were eliminated
const model_getRawUserNfts = async (userAddress: string) => {
  const alchemyGetNftsResponse = await alchemy.nft.getNftsForOwner(
    userAddress,
    {
      contractAddresses: [testContract.address],
      tokenUriTimeoutInMs: 10000,
    }
  );
  return alchemyGetNftsResponse.ownedNfts;
};

function addCompetingStatus(
  userNftsRaw: OwnedNft[],
  shouldIncludeEliminated: boolean
) {
  const userNfts: VitoshiNft[] = [];

  userNftsRaw.forEach((nft) => {
    let isNftCompeting: boolean = false;
    const competingStatusVal = model_getNftStatus(nft);
    if (competingStatusVal === "Competing") isNftCompeting = true;

    if (shouldIncludeEliminated || isNftCompeting)
      userNfts.push({
        tokenId: Number(nft.tokenId),
        name: nft.rawMetadata?.name || "no name found",
        image: nft.media[0]?.raw || "no image found",
        isCompeting: isNftCompeting,
      });
  });
  return userNfts;
}

function model_getNftStatus(nft: OwnedNft): string | undefined {
  if (nft.rawMetadata === undefined) return;
  const attributes = nft.rawMetadata.attributes;
  if (attributes === undefined) return;
  const statusAttribute = attributes.find(
    (attr) => attr.trait_type === "Status"
  );
  if (statusAttribute) {
    return statusAttribute.value;
  } else {
    return undefined;
  }
}

async function model_getAllUserNfts(
  _userAddress: string
): Promise<VitoshiNft[]> {
  const rawNfts = await model_getRawUserNfts(_userAddress);
  const userNftsWithStatus = addCompetingStatus(rawNfts, true);
  return userNftsWithStatus;
}

// two checks. 1. Does user own nft 2. Is nft status 'competing'
export async function doesUserOwnValidContestant(
  _contestant: number,
  _userAddress: string
): Promise<boolean> {
  const rawNfts = await model_getRawUserNfts(_userAddress);

  console.log("_contestant:", _contestant);
  console.log("_userAddress:", _userAddress);

  const rawNftsArrLength = rawNfts.length;
  for (let i = 0; i < rawNftsArrLength; i++) {
    const nft = rawNfts[i];
    const competingStatusVal = model_getNftStatus(nft);

    if (
      competingStatusVal === "Competing" &&
      Number(nft.tokenId) === _contestant
    )
      return true;
  }

  return false;
}

export { model_getAllUserNfts };
