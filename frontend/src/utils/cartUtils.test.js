import assert from "node:assert";
import { getUnitOptions, calculateCartTotals } from "./cartUtils.js";

console.log("🚀 Running Frontend Cart Logic Unit Tests...");

// Test Case 1: getUnitOptions for standard "Hộp 10 vỉ x 10 viên"
console.log("\n1. Testing Hộp 10 vỉ x 10 viên...");
const options1 = getUnitOptions("Hộp 10 vỉ x 10 viên", "Viên", 500);
assert.strictEqual(options1.length, 3);
assert.strictEqual(options1[0].unit, "Viên");
assert.strictEqual(options1[0].conversion, 1);
assert.strictEqual(options1[0].price, 500);

assert.strictEqual(options1[1].unit, "Vỉ");
assert.strictEqual(options1[1].conversion, 10);
assert.strictEqual(options1[1].price, 5000);

assert.strictEqual(options1[2].unit, "Hộp");
assert.strictEqual(options1[2].conversion, 100);
assert.strictEqual(options1[2].price, 50000);
console.log("✓ Passed Case 1!");

// Test Case 2: getUnitOptions for "Hộp 15 vỉ x 12 viên" (12-tablet blisters)
console.log("\n2. Testing 12-tablet blister packaging...");
const options2 = getUnitOptions("Hộp 15 vỉ x 12 viên", "Viên", 1000);
assert.strictEqual(options2.length, 3);
assert.strictEqual(options2[1].unit, "Vỉ");
assert.strictEqual(options2[1].conversion, 12);
assert.strictEqual(options2[1].price, 12000);

assert.strictEqual(options2[2].unit, "Hộp");
assert.strictEqual(options2[2].conversion, 180);
console.log("✓ Passed Case 2!");

// Test Case 3: getUnitOptions for loose box "Hộp 100 viên"
console.log("\n3. Testing loose packaging Hộp 100 viên...");
const options3 = getUnitOptions("Hộp 100 viên", "Viên", 1000);
assert.strictEqual(options3.length, 2);
assert.strictEqual(options3[0].unit, "Viên");
assert.strictEqual(options3[1].unit, "Hộp");
assert.strictEqual(options3[1].conversion, 100);
assert.strictEqual(options3[1].price, 100000);
console.log("✓ Passed Case 3!");

// Test Case 4: calculateCartTotals with default and custom prices
console.log("\n4. Testing cart totals calculation...");
const mockCart = [
  {
    ID: 1,
    GiaBan: 500,
    quantity: 5,
    selectedUnit: { unit: "Viên", conversion: 1, price: 500 }
  },
  {
    ID: 2,
    GiaBan: 50000,
    quantity: 2,
    selectedUnit: { unit: "Hộp", conversion: 100, price: 50000 },
    customPrice: 45000 // overridden price
  }
];

const total = calculateCartTotals(mockCart);
// Expected: (500 * 5) + (45000 * 2) = 2500 + 90000 = 92500
assert.strictEqual(total, 92500);
console.log("✓ Passed Case 4!");

console.log("\n🎉 ALL FRONTEND LOGIC TESTS PASSED SUCCESSFULLY!");
