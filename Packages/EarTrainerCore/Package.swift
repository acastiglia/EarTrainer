// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "EarTrainerCore",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [
        .library(name: "EarTrainerCore", targets: ["EarTrainerCore"]),
    ],
    targets: [
        .target(name: "EarTrainerCore"),
        .testTarget(name: "EarTrainerCoreTests", dependencies: ["EarTrainerCore"]),
    ]
)
