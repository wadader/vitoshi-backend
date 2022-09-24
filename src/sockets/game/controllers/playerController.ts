import { hasEmitObjectI, playerPositionI, gameMapType } from "../../types";
import { MAP_DIMENSIONS } from "../GAME_CONSTANTS";

export const movePlayerLeftFunction = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedPlayerPosition: playerPositionI,
  _gameMap: gameMapType
) => {
  let { playerCurrentX, playerCurrentY } = _selectedPlayerPosition;

  if (playerCurrentX !== 0) {
    _gameMap[playerCurrentX][playerCurrentY] = null;
    _selectedPlayerPosition.playerCurrentX = playerCurrentX - 1;
    _gameMap[_selectedPlayerPosition.playerCurrentX][playerCurrentY] = {
      elementType: "player",
      elementIndex: 0,
      elementPosition: {
        x: _selectedPlayerPosition.playerCurrentX,
        y: _selectedPlayerPosition.playerCurrentY,
      },
      isActive: true,
    };
  }

  _socket.emit("updatePlayerPosition", _selectedPlayerPosition);
};

export const movePlayerRightFunction = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedPlayerPosition: playerPositionI,
  _gameMap: gameMapType
) => {
  let { playerCurrentX, playerCurrentY } = _selectedPlayerPosition;

  if (playerCurrentX !== MAP_DIMENSIONS.MAX_WIDTH - 1) {
    
    _gameMap[playerCurrentX][playerCurrentY] = null;
    _selectedPlayerPosition.playerCurrentX = playerCurrentX + 1;
    _gameMap[_selectedPlayerPosition.playerCurrentX][playerCurrentY] = {
      elementType: "player",
      elementIndex: 0,
      elementPosition: {
        x: _selectedPlayerPosition.playerCurrentX,
        y: _selectedPlayerPosition.playerCurrentY,
      },
      isActive: true,
    };
  }

  _socket.emit("updatePlayerPosition", _selectedPlayerPosition);
};

export const printMap = (
  // _selectedPlayerPosition: any,
  _gameMap: gameMapType
  // playerCurrentY: any
) => {
  // console.log(
  //   "x:" + _selectedPlayerPosition.playerCurrentX + " y:" + playerCurrentY,
  //   "player"
  // );

  // console.log(
  //   _gameMap[_selectedPlayerPosition.playerCurrentX][playerCurrentY] === null,
  //   "isPlayerPositionNull?"
  // );

  // console.log(_gameMap.length, "no of columns");

  // console.log(_gameMap[0].length, "no of rows");

  for (var i = 0; i < _gameMap[0].length; i++) {
    let rowString = "";
    for (var z = 0; z < _gameMap.length; z++) {
      if (_gameMap[z][i] === null) {
        rowString = rowString + " _ ";
      } else if (_gameMap[z][i]?.elementType === "player") {
        rowString = rowString + " X ";
      } else if (_gameMap[z][i]?.elementType === "laser") {
        rowString = rowString + " ^ ";
      } else if (_gameMap[z][i]?.elementType === "enemy") {
        rowString = rowString + " # ";
      }
    }
    console.log(rowString);
  }
  console.log(
    "-------------------------------------------------------------------------------------"
  );
};
