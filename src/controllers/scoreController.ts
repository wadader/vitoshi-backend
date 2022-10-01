import express from "express";
// import { connection } from "../database/database";

// export async function getSpaceInvaderScore(
//   req: express.Request,
//   res: express.Response,
//   next: express.NextFunction
// ) {
//   const contestant = req.query.contestant;

//   if (!contestant) {
//     res.status(400).json({
//       status: false,
//       message: "contestant missing",
//     });
//     return;
//   }

//   connection.query(
//     `SELECT * FROM 'space_invaders' WHERE 'contestant' = ?`,
//     [contestant],
//     function (err, result) {
//       if (err) {
//         console.log(err, "getSpaceInvaderScore error");
//         throw err;
//       } else {
//         console.log(result, "space invader score result");
//         res.status(200).json({
//           status: true,
//           message: "score retrieved",
//         });
//       }
//     }
//   );
// }

export {}