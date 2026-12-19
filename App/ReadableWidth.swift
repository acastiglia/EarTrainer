import SwiftUI

extension View {
    func readableWidth(_ maxWidth: CGFloat = 720) -> some View {
        modifier(ReadableWidth(maxWidth: maxWidth))
    }
}

private struct ReadableWidth: ViewModifier {
    let maxWidth: CGFloat

    func body(content: Content) -> some View {
        GeometryReader { proxy in
            content.contentMargins(.horizontal, max((proxy.size.width - maxWidth) / 2, 0), for: .scrollContent)
        }
    }
}
