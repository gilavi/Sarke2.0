# Android inspection photos

Seven original supplied JPEG files, copied byte-for-byte from Desktop/
`შემოწმების აქტების ლოგოები` on 2026-12-17. The .jfif filenames were renamed
to .jpg for Metro compatibility; images were not recompressed, cropped or edited.

| Asset | Target |
| --- | --- |
| facade-scaffold.jpg | ფასადის ხარაჩო / xaracho |
| harness.jpg | დამცავი ქამრები / harness |
| large-loader.jpg | დიდი ციცხვიანი დამტვირთველი / canonical large-loader template |
| general-equipment.jpg | ტექნიკური აღჭურვილობა / general_equipment |
| cargo-platform.jpg | ტვირთის მიმღები პლატფორმა / cargo_platform |
| safety-net.jpg | დამცავი ბადე / safety_net_inspection |
| lifting-equipment.jpg | ტვირთის ასაწევი მოწყობილობები / lifting_accessories_inspection |

Canonical resolver: `components/inspectionArtwork.android.ts` via
`InspectionTypeAvatar`. Do not overwrite the legacy `ilu/` files: iOS and
categories without a supplied replacement retain them. Large loader and bobcat
share a category, so templateId must be passed to resolve that replacement.
