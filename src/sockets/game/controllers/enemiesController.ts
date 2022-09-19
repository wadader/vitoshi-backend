import {hasEmitObjectI,isGeneratingEnemiesObjI,enemyPositionI} from "../../types";

export const generateRandomEnemy = <SocketType extends hasEmitObjectI>(
    _socket: SocketType,
    _selectedPlayerEnemiesArr: (enemyPositionI | null)[],
    _enemyCreationDelay: number,
    _isGeneratingEnemiesObject:isGeneratingEnemiesObjI
  ) => {
    console.log(
      "creating a new enemy after a delay of " + _enemyCreationDelay + " ms"
    );
    if (_isGeneratingEnemiesObject.isGeneratingEnemies) {
      setTimeout(() => {
        //note in index. Push returns length. Then we subtract 1 to get the latest index
        let createdEnemyIndex =
          _selectedPlayerEnemiesArr.push({
            enemyY: 0,
            enemyX: Math.floor(Math.random() * 10),
          }) - 1;

          _socket.emit("createEnemy", {
          enemyIndex: createdEnemyIndex,
          enemyPosition: _selectedPlayerEnemiesArr[createdEnemyIndex],
        });

        let newEnemyCreationDelay = _enemyCreationDelay;
        if (newEnemyCreationDelay < 1000) {
        } else {
          newEnemyCreationDelay =
            newEnemyCreationDelay - (createdEnemyIndex + 1) * 10;
        }

        generateRandomEnemy(
          _socket,
          _selectedPlayerEnemiesArr,
          newEnemyCreationDelay,
          _isGeneratingEnemiesObject
        );
      }, _enemyCreationDelay);
    } else {
      return;
    }
  }

export const destroyEnemyFunc = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedPlayerEnemiesArr: (enemyPositionI | null)[],
  _enemyIndex: number
) => {
  console.log("Telling client to Destroy Enemy at " + _enemyIndex);

  let selectedEnemy = _selectedPlayerEnemiesArr[_enemyIndex];
  _socket.emit("destroyEnemy", {
    _enemyIndex,
  });
  selectedEnemy = null;
  console.log(
    _selectedPlayerEnemiesArr[_enemyIndex],
    "This destoryed enemy value should be null. If not, there's a problem"
  );
};