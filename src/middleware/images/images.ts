import { Image } from "../../model/Players/images/images";

const userAvatarsDir = "./uploads/imgs/user-avatars";
const imageFieldName = "pfp_image";

const image = new Image(userAvatarsDir, imageFieldName);

const createPlayerMw = image.createPlayerMw;
const updatePlayerMw = image.updatePlayerMw;

export { createPlayerMw, updatePlayerMw };
