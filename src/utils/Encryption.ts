import { env_Vars } from "../config/config";
import crypto from "crypto";
import { getIv } from "../model/nfts/encryption";

class Encryption {
  iv: Buffer | undefined;

  constructor() {}

  init = async () => {
    console.log("Creating encryptor: this message should only appear once");
    const foundIv = await getIv();

    this.iv = foundIv;
  };

  encrypt = (game_identifier: Buffer): Buffer => {
    if (!this.iv) throw "encryption not initialized ";
    const cipher = crypto.createCipheriv(
      "aes-256-cbc",
      env_Vars.Game.TETRIS_KEY,
      this.iv
    );
    return Buffer.concat([cipher.update(game_identifier), cipher.final()]);
  };

  decrypt(_encrypted: Buffer): Buffer {
    if (!this.iv) throw "encryption not initialized ";
    const decipher = crypto.createDecipheriv(
      "aes-256-cbc",
      env_Vars.Game.TETRIS_KEY,
      this.iv
    );
    return Buffer.concat([decipher.update(_encrypted), decipher.final()]);
  }
}

export const encryptor = new Encryption();
encryptor.init();
