package pesanan

import (
	"math"
	"strings"
)

type courierRateSpec struct {
	Code     string
	Layanan  string
	Label    string
	Estimasi string
	BaseFee  float64
	PerKm    float64
	PerKg    float64
}

var courierSpecs = []courierRateSpec{
	{Code: "jne", Layanan: "REG", Label: "JNE Reguler", Estimasi: "2-3 hari", BaseFee: 10000, PerKm: 300, PerKg: 6000},
	{Code: "sicepat", Layanan: "BEST", Label: "SiCepat BEST", Estimasi: "1-2 hari", BaseFee: 13000, PerKm: 350, PerKg: 7500},
	{Code: "jnt", Layanan: "EZ", Label: "J&T Express", Estimasi: "2-4 hari", BaseFee: 9000, PerKm: 280, PerKg: 5500},
	{Code: "gosend", Layanan: "INSTANT", Label: "Instan / Same Day", Estimasi: "Hari ini", BaseFee: 15000, PerKm: 1200, PerKg: 2000},
}

func haversineKm(lat1, lng1, lat2, lng2 float64) float64 {
	const earthRadiusKm = 6371.0
	toRad := func(deg float64) float64 { return deg * math.Pi / 180 }
	dLat := toRad(lat2 - lat1)
	dLon := toRad(lng2 - lng1)
	a := math.Sin(dLat/2)*math.Sin(dLat/2) +
		math.Cos(toRad(lat1))*math.Cos(toRad(lat2))*
			math.Sin(dLon/2)*math.Sin(dLon/2)
	return 2 * earthRadiusKm * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
}

// MinCourierFee returns the minimum base fee for a supported paid courier.
func MinCourierFee(courier string) (float64, bool) {
	code := strings.ToLower(strings.TrimSpace(courier))
	for _, spec := range courierSpecs {
		if spec.Code == code {
			return spec.BaseFee, true
		}
	}
	return 0, false
}

// EstimateShipping calculates dynamic courier rates using origin/destination coordinates and total weight.
func (s *Service) EstimateShipping(req ShippingEstimateRequest) []ShippingEstimateOption {
	weightGram := req.WeightGram
	if weightGram <= 0 {
		weightGram = 500
	}
	weightKg := math.Ceil(float64(weightGram) / 1000.0)
	if weightKg < 1 {
		weightKg = 1
	}

	distanceKm := 15.0
	if req.OriginLat != nil && req.OriginLng != nil && req.DestLat != nil && req.DestLng != nil {
		distanceKm = math.Round(haversineKm(*req.OriginLat, *req.OriginLng, *req.DestLat, *req.DestLng)*10) / 10
		if distanceKm < 1 {
			distanceKm = 1
		}
	}

	allowed := make(map[string]bool)
	for _, k := range req.KurirAktif {
		if clean := strings.ToLower(strings.TrimSpace(k)); clean != "" {
			allowed[clean] = true
		}
	}

	var results []ShippingEstimateOption
	for _, spec := range courierSpecs {
		if len(allowed) > 0 && !allowed[spec.Code] {
			continue
		}
		rawFee := spec.BaseFee + (distanceKm * spec.PerKm) + ((weightKg - 1) * spec.PerKg)
		roundedFee := math.Ceil(rawFee/500.0) * 500.0
		results = append(results, ShippingEstimateOption{
			Kurir:     spec.Code,
			Layanan:   spec.Layanan,
			Label:     spec.Label,
			Estimasi:  spec.Estimasi,
			Ongkir:    roundedFee,
			JarakKm:   distanceKm,
			BeratGram: weightGram,
		})
	}
	return results
}
