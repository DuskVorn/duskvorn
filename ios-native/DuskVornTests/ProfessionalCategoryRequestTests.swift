import Foundation
import XCTest
@testable import DuskVorn

final class ProfessionalCategoryRequestTests: XCTestCase {

    func testCategoryRequestEncodesSelectedCanonicalValue() throws {
        let data = try JSONEncoder().encode(
            ProfessionalCategoryRequest(category: "Software Development")
        )
        let object = try XCTUnwrap(
            JSONSerialization.jsonObject(with: data) as? [String: Any]
        )

        XCTAssertEqual(object.count, 1)
        XCTAssertEqual(object["category"] as? String, "Software Development")
    }

    func testCategoryRequestEncodesNullWhenClearingSelection() throws {
        let data = try JSONEncoder().encode(
            ProfessionalCategoryRequest(category: nil)
        )
        let object = try XCTUnwrap(
            JSONSerialization.jsonObject(with: data) as? [String: Any]
        )

        XCTAssertEqual(object.count, 1)
        XCTAssertTrue(object["category"] is NSNull)
    }

    func testVisibilityRequestEncodesOnlyVisibilityField() throws {
        let data = try JSONEncoder().encode(
            ProfessionalCategoryVisibilityRequest(showCategory: false)
        )
        let object = try XCTUnwrap(
            JSONSerialization.jsonObject(with: data) as? [String: Any]
        )

        XCTAssertEqual(object.count, 1)
        XCTAssertEqual(object["showCategory"] as? Bool, false)
    }
}
