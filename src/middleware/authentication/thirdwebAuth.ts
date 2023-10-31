import { ThirdwebAuth } from "@thirdweb-dev/auth/express";
import { PrivateKeyWallet } from "@thirdweb-dev/auth/evm";
import { env_Vars } from "../../config/config";
import { Login } from "../../model/login";
import { profiles } from "../../model/init";
import { image } from "../images/images";

// const logins = new Login();

const { authRouter, authMiddleware, getUser } = ThirdwebAuth({
  domain: env_Vars.Auth.THIRDWEB_AUTH_DOMAIN,
  wallet: new PrivateKeyWallet(env_Vars.Auth.THIRDWEB_AUTH_PRIVATE_KEY),
  authOptions: {
    validateNonce: async (nonce: string) => {
      console.log("nonce:", nonce);
    },

    //   const doesNonceExist = await logins.geDoesNonceExist(nonce);
    //   if (doesNonceExist) {
    //     throw new Error("Nonce has already been used!");
    //   }
    //   // Otherwise save nonce in database or storage for later validation
    //   logins.saveNonce(nonce);
    // },
  },
  callbacks: {
    onUser: async (user) => {
      try {
        const profile = await profiles.getProfileDetailsAddress(user.address);
        if (profile && profile.user_name) {
          const data = {
            userName: profile.user_name,
            pfpFilename: image.getFilenameFromLocation(profile.pfp_location),
            isProfileCreated: true,
          };
          return data;
        }
      } catch (e) {
        console.error("onUser:", e);
        return;
      }
    },
  },
});

export { authMiddleware, authRouter, getUser };
