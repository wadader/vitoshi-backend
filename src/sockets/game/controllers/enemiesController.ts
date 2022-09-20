import {
  hasEmitObjectI,
  isGeneratingEnemiesObjI,
  enemyPositionI,
  gameMapType,
} from "../../types";

export const generateRandomEnemy = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedPlayerEnemiesArr: (enemyPositionI | null)[],
  _enemyCreationDelay: number,
  _isGeneratingEnemiesObject: isGeneratingEnemiesObjI,
  _selectedGameMapArr: gameMapType
) => {
  console.log(
    "creating a new enemy after a delay of " + _enemyCreationDelay + " ms"
  );

  if (_isGeneratingEnemiesObject.isGeneratingEnemies) {
    setTimeout(() => {
      const newEnemyX = Math.floor(Math.random() * 10);

      if (_selectedGameMapArr[newEnemyX][0] === null) {
        //note in index. Push returns length. Then we subtract 1 to get the latest index
        let createdEnemyIndex =
          _selectedPlayerEnemiesArr.push({
            enemyY: 0,
            enemyX: newEnemyX,
          }) - 1;

        _selectedGameMapArr[newEnemyX][0] = {
          elementIndex: createdEnemyIndex,
          elementType: "enemy",
        };

        _socket.emit("createEnemy", {
          enemyIndex: createdEnemyIndex,
          enemyPosition: _selectedPlayerEnemiesArr[createdEnemyIndex],
        });

        let newEnemyCreationDelay =
          _enemyCreationDelay - (4 ^ createdEnemyIndex) * 1;
        if (newEnemyCreationDelay < 200) {
          newEnemyCreationDelay = _enemyCreationDelay;
        }

        if (newEnemyCreationDelay)
          generateRandomEnemy(
            _socket,
            _selectedPlayerEnemiesArr,
            newEnemyCreationDelay,
            _isGeneratingEnemiesObject,
            _selectedGameMapArr
          );
      } else {
        console.log("created enemy will collide");
        generateRandomEnemy(
          _socket,
          _selectedPlayerEnemiesArr,
          _enemyCreationDelay,
          _isGeneratingEnemiesObject,
          _selectedGameMapArr
        );
      }
    }, _enemyCreationDelay);
  } else {
    return;
  }
};

export const destroyEnemyFunc = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedPlayerEnemiesArr: (enemyPositionI | null)[],
  _enemyIndex: number,
  _selectedGameMapArr: gameMapType
) => {
  console.log("Telling client to Destroy Enemy at " + _enemyIndex);

  let selectedEnemy = _selectedPlayerEnemiesArr[_enemyIndex];

  if (selectedEnemy) {
    _selectedGameMapArr[selectedEnemy.enemyX][selectedEnemy.enemyY] = null;

    _selectedPlayerEnemiesArr[_enemyIndex] = null;

    _socket.emit("destroyEnemy", {
      _enemyIndex,
    });

    console.log(
      _selectedPlayerEnemiesArr[_enemyIndex],
      "This destoryed enemy value should be null. If not, there's a problem"
    );
  } else {
    console.log(selectedEnemy, "not found while destroying");
  }
};
