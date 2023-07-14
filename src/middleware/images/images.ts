import { Image } from "../../model/Players/images/images";

const userAvatarsDir = "./uploads/imgs/user-avatars";
const imageFieldName = "test";

const image = new Image(userAvatarsDir, imageFieldName);

const imageSingle = image.getUploadSingleImageMw();

export { imageSingle };
