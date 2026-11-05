import { useState } from "react";
import { equipmentList } from "./types";
import EquipmentRow from "./EquipmentRow";
import "./App.css";

function App() {
  const [checkedOutIds, setCheckedOutIds] = useState<number[]>([]);

  function handleToggle(id: number) {
    setCheckedOutIds((prevIds) => {
      if (prevIds.includes(id)) {
        return prevIds.filter((existingId) => existingId !== id);
      } else {
        return [...prevIds, id];
      }
    });
  }

  return (
    <main>
      <h1>Gym Equipment Tracker</h1>
      <p>{checkedOutIds.length} of {equipmentList.length} items checked out.</p>

      <table>
        <caption>Current gym equipment status</caption>
        <thead>
          <tr>
            <th scope="col">ID</th>
            <th scope="col">Item</th>
            <th scope="col">Category</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody>
          {equipmentList.map((equipment) => (
            <EquipmentRow
              key={equipment.id}
              equipment={equipment}
              checkedOut={checkedOutIds.includes(equipment.id)}
              onToggle={handleToggle}
            />
          ))}
        </tbody>
      </table>
    </main>
  );
}

export default App;
