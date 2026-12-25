export default function ShopLoading() {
  return (
    <div className="bg-white min-h-[70vh] animate-pulse">
      <div className="w-[min(1240px,92%)] mx-auto py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="h-3 w-44 rounded bg-[#EFE7D6]" />
            <div className="h-12 sm:h-16 w-4/5 rounded bg-[#F5EFE2]" />
            <div className="h-4 w-64 rounded bg-[#EFE7D6]" />
            <div className="h-20 w-full max-w-[540px] rounded bg-[#F5EFE2]" />
            <div className="h-12 w-52 rounded bg-[#E8DCC2]" />
          </div>
          <div className="lg:col-span-5">
            <div className="mx-auto max-w-[440px] h-[430px] sm:h-[490px] rounded-[18px] bg-[#F5EFE2] border border-[#EADFC8]" />
          </div>
        </div>
      </div>
    </div>
  );
}
